import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String texto = sc.nextLine();
        int numero = Integer.parseInt(texto.trim()); // trim antes de converter
        System.out.println("Dobro: " + (numero * 2));
    }
}
