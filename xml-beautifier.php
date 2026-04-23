<?php
/**
 * Plugin Name: XML Beautifier
 * Description: Shortcode [xml_beautifier] that renders a live XML formatter with a flattened element/attribute view.
 * Version:     1.0.0
 * Author:      Chen
 * License:     GPL-2.0-or-later
 * Text Domain: xml-beautifier
 */

if ( ! defined( 'ABSPATH' ) ) {
    exit;
}

define( 'XMLB_VERSION', '1.0.0' );
define( 'XMLB_URL', plugin_dir_url( __FILE__ ) );
define( 'XMLB_PATH', plugin_dir_path( __FILE__ ) );

function xmlb_register_assets() {
    wp_register_style(
        'xml-beautifier',
        XMLB_URL . 'assets/xml-beautifier.css',
        array(),
        XMLB_VERSION
    );

    wp_register_script(
        'xml-beautifier',
        XMLB_URL . 'assets/xml-beautifier.js',
        array(),
        XMLB_VERSION,
        true
    );
}
add_action( 'wp_enqueue_scripts', 'xmlb_register_assets' );

function xmlb_shortcode( $atts ) {
    $atts = shortcode_atts(
        array(
            'height'  => '400px',
            'indent'  => '2',
            'flatten' => 'true',
        ),
        $atts,
        'xml_beautifier'
    );

    wp_enqueue_style( 'xml-beautifier' );
    wp_enqueue_script( 'xml-beautifier' );

    $instance_id = 'xmlb-' . wp_generate_uuid4();
    $height      = esc_attr( $atts['height'] );
    $indent      = (int) $atts['indent'];
    $flatten     = filter_var( $atts['flatten'], FILTER_VALIDATE_BOOLEAN );

    $sample = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<users>\n  <user id=\"1\" role=\"admin\">\n    <name>Ada Lovelace</name>\n    <email>ada@example.com</email>\n  </user>\n  <user id=\"2\" role=\"engineer\">\n    <name>Alan Turing</name>\n    <email>alan@example.com</email>\n  </user>\n</users>";

    ob_start();
    ?>
    <div class="xmlb-wrap" id="<?php echo esc_attr( $instance_id ); ?>"
         data-indent="<?php echo esc_attr( $indent ); ?>"
         data-flatten="<?php echo $flatten ? 'true' : 'false'; ?>">
        <div class="xmlb-top" style="--xmlb-height: <?php echo $height; ?>;">
            <div class="xmlb-pane" data-section="input">
                <div class="xmlb-label-row">
                    <label class="xmlb-label" for="<?php echo esc_attr( $instance_id ); ?>-input">Raw XML</label>
                    <button type="button" class="xmlb-expand" aria-label="Expand" title="Expand">⛶</button>
                </div>
                <textarea id="<?php echo esc_attr( $instance_id ); ?>-input"
                          class="xmlb-input"
                          spellcheck="false"
                          placeholder="Paste XML here..."><?php echo esc_textarea( $sample ); ?></textarea>
            </div>
        </div>
        <div class="xmlb-panes" style="--xmlb-height: <?php echo $height; ?>;">
            <div class="xmlb-pane" data-section="output">
                <div class="xmlb-label-row">
                    <span class="xmlb-label">Beautified</span>
                    <span class="xmlb-status" aria-live="polite"></span>
                    <button type="button" class="xmlb-foldall" data-action="collapse" title="Collapse all">−</button>
                    <button type="button" class="xmlb-foldall" data-action="expand" title="Expand all">+</button>
                    <button type="button" class="xmlb-expand" aria-label="Expand" title="Expand">⛶</button>
                </div>
                <div class="xmlb-output" aria-live="polite"></div>
            </div>
            <?php if ( $flatten ) : ?>
                <div class="xmlb-flat" data-section="flat">
                    <div class="xmlb-label-row">
                        <span class="xmlb-label">Flattened values</span>
                        <button type="button" class="xmlb-expand" aria-label="Expand" title="Expand">⛶</button>
                    </div>
                    <ul class="xmlb-flat-list"></ul>
                </div>
            <?php endif; ?>
        </div>
    </div>
    <?php
    return ob_get_clean();
}
add_shortcode( 'xml_beautifier', 'xmlb_shortcode' );
